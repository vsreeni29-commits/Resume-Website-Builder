import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { Badge, Button, EmptyState, Switch } from "@/components/ui";
import { StringListEditor } from "@/components/profile/ItemForm";

describe("Switch", () => {
  it("is an accessible switch and toggles on click", () => {
    const onChange = vi.fn();
    render(<Switch checked={false} onChange={onChange} label="Include item" />);
    const el = screen.getByRole("switch", { name: "Include item" });
    expect(el).toHaveAttribute("aria-checked", "false");
    fireEvent.click(el);
    expect(onChange).toHaveBeenCalledWith(true);
  });
});

describe("Button", () => {
  it("disables while loading", () => {
    render(<Button loading>Save</Button>);
    expect(screen.getByRole("button", { name: /save/i })).toBeDisabled();
  });
});

describe("StringListEditor", () => {
  it("adds entries on Enter and removes via the chip button", () => {
    const onChange = vi.fn();
    render(<StringListEditor value={["React"]} onChange={onChange} label="Skills" />);
    const input = screen.getByLabelText("Add to Skills");
    fireEvent.change(input, { target: { value: "Node.js" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith(["React", "Node.js"]);
    fireEvent.click(screen.getByRole("button", { name: "Remove React" }));
    expect(onChange).toHaveBeenCalledWith([]);
  });
});

describe("EmptyState and Badge", () => {
  it("renders content", () => {
    render(
      <>
        <EmptyState title="Nothing here" description="Add something" />
        <Badge tone="green">2 pages</Badge>
      </>,
    );
    expect(screen.getByText("Nothing here")).toBeInTheDocument();
    expect(screen.getByText("2 pages")).toBeInTheDocument();
  });
});
