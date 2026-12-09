"""One generic CRUD router, reused for every simple resource (DRY)."""

from collections.abc import Callable, Sequence
from typing import Any

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, TypeAdapter, create_model
from sqlmodel import Session, SQLModel, select

from .db import SessionDep

Hook = Callable[[Session, Any], None]


def partial_model(model: type[SQLModel]) -> type[BaseModel]:
    """Same fields as `model`, all optional: the body of a PATCH request."""
    fields: dict[str, Any] = {
        name: (field.annotation | None, None) for name, field in model.model_fields.items()
    }
    return create_model(f"{model.__name__}Update", **fields)


def get_or_404[T: SQLModel](session: Session, model: type[T], item_id: int) -> T:
    item = session.get(model, item_id)
    if item is None:
        raise HTTPException(404, f"{model.__name__} {item_id} not found")
    return item


def crud_router(
    model: type[SQLModel],
    create_schema: type[SQLModel],
    prefix: str,
    *,
    filters: Sequence[str] = (),
    after_create: Hook | None = None,
    before_update: Callable[[Session, Any, dict[str, Any]], None] | None = None,
) -> APIRouter:
    """List / get / create / patch / delete for `model` under `/{prefix}`.

    `filters` names columns that may be used as exact-match query parameters on list.
    """
    router = APIRouter(prefix=f"/{prefix}", tags=[prefix])
    update_schema = partial_model(create_schema)
    filter_types = {name: TypeAdapter(model.model_fields[name].annotation) for name in filters}

    @router.get("", response_model=list[model])
    def list_items(request: Request, session: SessionDep):
        stmt = select(model)
        for name, adapter in filter_types.items():
            if (raw := request.query_params.get(name)) is not None:
                stmt = stmt.where(getattr(model, name) == adapter.validate_python(raw))
        return session.exec(stmt).all()

    @router.get("/{item_id}", response_model=model)
    def get_item(item_id: int, session: SessionDep):
        return get_or_404(session, model, item_id)

    @router.post("", response_model=model, status_code=201)
    def create_item(payload: create_schema, session: SessionDep):  # type: ignore[valid-type]
        item = model.model_validate(payload)
        session.add(item)
        session.commit()
        session.refresh(item)
        if after_create:
            after_create(session, item)
            session.commit()
            session.refresh(item)
        return item

    @router.patch("/{item_id}", response_model=model)
    def update_item(item_id: int, payload: update_schema, session: SessionDep):  # type: ignore[valid-type]
        item = get_or_404(session, model, item_id)
        changes = payload.model_dump(exclude_unset=True)
        if before_update:
            before_update(session, item, changes)
        item.sqlmodel_update(changes)
        session.add(item)
        session.commit()
        session.refresh(item)
        return item

    @router.delete("/{item_id}", status_code=204)
    def delete_item(item_id: int, session: SessionDep) -> None:
        session.delete(get_or_404(session, model, item_id))
        session.commit()

    return router
