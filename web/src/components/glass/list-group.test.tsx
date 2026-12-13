import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ListGroup, ListRow } from "@/components/glass/list-group";

describe("ListGroup / ListRow", () => {
  it("names the list by its header and renders rows as list items", () => {
    render(
      <ListGroup header="This cycle">
        <ListRow title="Rent" subtitle="Due 01/12" amount={350} />
        <ListRow title="Water" amount={null} />
      </ListGroup>,
    );
    const list = screen.getByRole("list", { name: "This cycle" });
    const rows = within(list).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent(/Rent.*Due 01\/12.*€350,00/);
    expect(rows[1]).toHaveTextContent("—");
  });

  it("makes the row a link or a button and keeps a trailing control separate", async () => {
    const onClick = vi.fn();
    const onPaid = vi.fn();
    render(
      <ListGroup label="Λίστα">
        <ListRow title="Obligations" href="/obligations" amount={10} />
        <ListRow title="Electricity" onClick={onClick} trailing={<button onClick={onPaid}>Paid</button>} />
      </ListGroup>,
    );
    expect(screen.getByRole("link", { name: /Obligations/ })).toHaveAttribute("href", "/obligations");
    await userEvent.click(screen.getByRole("button", { name: /Electricity/ }));
    await userEvent.click(screen.getByRole("button", { name: "Paid" }));
    expect(onClick).toHaveBeenCalledOnce();
    expect(onPaid).toHaveBeenCalledOnce();
  });

  it("marks incoming amounts with a plus sign, not colour alone", () => {
    render(
      <ListGroup label="l">
        <ListRow title="Refund" amount={6.5} incoming />
      </ListGroup>,
    );
    expect(screen.getByRole("listitem")).toHaveTextContent(/\+€6,50/);
  });
});
