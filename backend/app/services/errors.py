"""Errors raised by services and turned into HTTP responses in main.py."""


class NotFound(Exception):
    def __init__(self, what: str) -> None:
        super().__init__(f"{what} not found")
        self.what = what


class Invalid(Exception):
    """Input that passed the schema but breaks a rule that needs the database."""

    def __init__(self, field: str, message: str) -> None:
        super().__init__(f"{field}: {message}")
        self.field = field
        self.message = message
