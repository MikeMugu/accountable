"""Alembic runs the migrations on the connection db.migrate gives it, never from a config file."""

from alembic import context

from backend.app.tables import metadata

connection = context.config.attributes["connection"]
# Batch mode lets SQLite, which can't alter most of a table in place, copy the table instead.
context.configure(connection=connection, target_metadata=metadata, render_as_batch=True)
with context.begin_transaction():
    context.run_migrations()
