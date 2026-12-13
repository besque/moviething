"""add updated_at, constraints, indexes, and cascade fks

Revision ID: 9c4e2f1a8b3d
Revises: 830c13306c0d
Create Date: 2026-12-13 18:30:00.000000

"""
from typing import Sequence, Union

from alembic import context, op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "9c4e2f1a8b3d"
down_revision: Union[str, Sequence[str], None] = "830c13306c0d"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


_USER_FKS: tuple[tuple[str, str, str], ...] = (
    ("user_movie", "user_id", "users"),
    ("follows", "follower_id", "users"),
    ("follows", "following_id", "users"),
    ("feed_items", "user_id", "users"),
    ("feed_items", "actor_id", "users"),
    ("taste_similarity", "user_id_a", "users"),
    ("taste_similarity", "user_id_b", "users"),
)


def _replace_fk(table: str, col: str, ref_table: str, ondelete: str | None) -> None:
    bind = op.get_bind()
    fk_name = None
    if not context.is_offline_mode():
        inspector = sa.inspect(bind)
        for fk in inspector.get_foreign_keys(table):
            if fk.get("constrained_columns") == [col] and fk.get("referred_table") == ref_table:
                fk_name = fk.get("name")
                break
    if fk_name is None:
        fk_name = f"{table}_{col}_fkey"

    op.drop_constraint(fk_name, table, type_="foreignkey")
    op.create_foreign_key(
        f"{table}_{col}_fkey",
        table,
        ref_table,
        [col],
        ["id"],
        ondelete=ondelete,
    )


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column("user_movie", sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True))
    op.execute("UPDATE user_movie SET updated_at = created_at WHERE updated_at IS NULL")
    op.alter_column(
        "user_movie",
        "updated_at",
        existing_type=sa.DateTime(timezone=True),
        nullable=False,
    )

    op.execute(
        "DELETE FROM follows WHERE id NOT IN "
        "(SELECT MIN(id) FROM follows GROUP BY follower_id, following_id)"
    )
    op.execute(
        "DELETE FROM taste_similarity WHERE id NOT IN "
        "(SELECT MIN(id) FROM taste_similarity GROUP BY user_id_a, user_id_b)"
    )

    op.create_unique_constraint("uq_follows_pair", "follows", ["follower_id", "following_id"])
    op.create_unique_constraint(
        "uq_taste_similarity_pair",
        "taste_similarity",
        ["user_id_a", "user_id_b"],
    )

    op.create_index("ix_user_movie_movie_id", "user_movie", ["movie_id"], unique=False)
    op.create_index(
        "ix_user_movie_user_status_created",
        "user_movie",
        ["user_id", "status", "created_at"],
        unique=False,
    )
    op.create_index("ix_follows_following_id", "follows", ["following_id"], unique=False)
    op.create_index(
        "ix_feed_items_user_created",
        "feed_items",
        ["user_id", "created_at"],
        unique=False,
    )

    for table, col, ref_table in _USER_FKS:
        _replace_fk(table, col, ref_table, ondelete="CASCADE")


def downgrade() -> None:
    """Downgrade schema."""
    for table, col, ref_table in reversed(_USER_FKS):
        _replace_fk(table, col, ref_table, ondelete=None)

    op.drop_index("ix_feed_items_user_created", table_name="feed_items")
    op.drop_index("ix_follows_following_id", table_name="follows")
    op.drop_index("ix_user_movie_user_status_created", table_name="user_movie")
    op.drop_index("ix_user_movie_movie_id", table_name="user_movie")

    op.drop_constraint("uq_taste_similarity_pair", "taste_similarity", type_="unique")
    op.drop_constraint("uq_follows_pair", "follows", type_="unique")

    op.drop_column("user_movie", "updated_at")
