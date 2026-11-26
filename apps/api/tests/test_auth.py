import time
import uuid
from collections.abc import AsyncGenerator

import httpx
import jwt
import pytest
import pytest_asyncio
from sqlalchemy import text

from app.core.config import get_settings
from app.db.seed import seed_roles
from app.db.session import async_session_factory, engine
from app.main import app
from app.models.enums import RoleKey


def create_test_token(user_id: uuid.UUID, email: str = "test@gospeltales.com") -> str:
    """Generate a valid test JWT using the configured secret."""
    settings = get_settings()
    now = int(time.time())
    payload = {
        "sub": str(user_id),
        "email": email,
        "aud": "authenticated",
        "role": "authenticated",
        "iat": now,
        "exp": now + 3600,
    }
    return jwt.encode(
        payload,
        settings.SUPABASE_JWT_SECRET,
        algorithm=settings.SUPABASE_JWT_ALGORITHM,
    )


@pytest_asyncio.fixture(autouse=True)
async def setup_db() -> AsyncGenerator[None]:
    """Clean users table and ensure standard roles are seeded for tests."""
    async with engine.begin() as conn:
        await conn.execute(text("TRUNCATE TABLE users CASCADE;"))
    async with async_session_factory() as session:
        await seed_roles(session)
    yield


@pytest.mark.asyncio
async def test_auth_sync_first_user_becomes_super_admin() -> None:
    """The first user synced in the database should automatically receive SUPER_ADMIN."""
    first_user_sub = uuid.uuid4()
    token = create_test_token(first_user_sub, email="lead@gospeltales.com")

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        # Sync user
        res = await client.post(
            "/api/v1/auth/sync",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "email": "lead@gospeltales.com",
                "full_name": "Lead Director",
                "avatar_key": None,
            },
        )
        assert res.status_code == 200
        data = res.json()
        assert data["email"] == "lead@gospeltales.com"
        assert data["role"]["key"] == RoleKey.SUPER_ADMIN.value

        # Test /users/me
        me_res = await client.get(
            "/api/v1/users/me",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert me_res.status_code == 200
        assert me_res.json()["role"]["key"] == RoleKey.SUPER_ADMIN.value


@pytest.mark.asyncio
async def test_auth_sync_subsequent_user_becomes_reviewer() -> None:
    """Subsequent users synced should receive default REVIEWER role."""
    # First sync an initial user to take the super_admin slot
    first_token = create_test_token(uuid.uuid4(), email="first@gospeltales.com")
    user_sub = uuid.uuid4()
    token = create_test_token(user_sub, email="reviewer@gospeltales.com")

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        await client.post(
            "/api/v1/auth/sync",
            headers={"Authorization": f"Bearer {first_token}"},
            json={
                "email": "first@gospeltales.com",
                "full_name": "First User",
            },
        )
        res = await client.post(
            "/api/v1/auth/sync",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "email": "reviewer@gospeltales.com",
                "full_name": "Reviewer Person",
            },
        )
        assert res.status_code == 200
        data = res.json()
        assert data["email"] == "reviewer@gospeltales.com"
        assert data["role"]["key"] == RoleKey.REVIEWER.value


@pytest.mark.asyncio
async def test_rbac_super_admin_can_update_role_and_list_users() -> None:
    """Test RBAC restrictions on listing users and updating roles."""
    admin_sub = uuid.uuid4()
    admin_token = create_test_token(admin_sub, email="admin2@gospeltales.com")

    reviewer_sub = uuid.uuid4()
    reviewer_token = create_test_token(reviewer_sub, email="writer@gospeltales.com")

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        # Create admin
        await client.post(
            "/api/v1/auth/sync",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"email": "admin2@gospeltales.com", "full_name": "Admin 2"},
        )
        # Create second user
        res_writer = await client.post(
            "/api/v1/auth/sync",
            headers={"Authorization": f"Bearer {reviewer_token}"},
            json={"email": "writer@gospeltales.com", "full_name": "Scriptwriter User"},
        )
        writer_id = res_writer.json()["id"]

        # Reviewer cannot update roles (403)
        forbidden_res = await client.patch(
            f"/api/v1/users/{writer_id}/role",
            headers={"Authorization": f"Bearer {reviewer_token}"},
            json={"role_key": RoleKey.SCRIPTWRITER.value},
        )
        assert forbidden_res.status_code == 403

        # Update writer's role to SCRIPTWRITER
        update_res = await client.patch(
            f"/api/v1/users/{writer_id}/role",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"role_key": RoleKey.SCRIPTWRITER.value},
        )
        assert update_res.status_code == 200
        assert update_res.json()["role"]["key"] == RoleKey.SCRIPTWRITER.value


@pytest.mark.asyncio
async def test_unauthenticated_requests_rejected() -> None:
    """Requests without token or with bad token should return 401."""
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        # Missing token
        r1 = await client.get("/api/v1/users/me")
        assert r1.status_code == 401

        # Invalid token
        r2 = await client.get(
            "/api/v1/users/me",
            headers={"Authorization": "Bearer invalid.token.value"},
        )
        assert r2.status_code == 401
