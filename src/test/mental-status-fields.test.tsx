import { useState } from "react";
import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MentalStatusFields } from "@/components/mental-status-fields";
import type { MentalStatusExam } from "@/lib/psychiatry";

afterEach(cleanup);

it("clears every finding, patient mood, and additional notes", () => {
  const onChange = vi.fn();
  render(<MentalStatusFields value={{ Insight: ["Grade 3"], "Subjective Mood": ["Worried"], "Additional MSE Notes": ["Details"] }} onChange={onChange} />);
  fireEvent.click(screen.getByRole("button", { name: "Clear All" }));
  expect(onChange).toHaveBeenCalledWith({});
});

it("retains subjective words and additional notes with other MSE findings", () => {
  const changes = vi.fn();
  function Form() {
    const [value, setValue] = useState<MentalStatusExam>({});
    return <MentalStatusFields value={value} onChange={(next) => { setValue(next); changes(next); }} />;
  }
  render(<Form />);
  fireEvent.change(screen.getByLabelText("Subjective Mood (Patient's words)"), { target: { value: "I feel anxious" } });
  fireEvent.change(screen.getByLabelText("Additional MSE Notes"), { target: { value: "Specific perception details" } });
  fireEvent.click(screen.getByRole("button", { name: "Normal / Unremarkable MSE" }));
  expect(changes).toHaveBeenLastCalledWith(expect.objectContaining({ "Subjective Mood": ["I feel anxious"], "Additional MSE Notes": ["Specific perception details"], Insight: ["Grade 5"], Judgment: ["Intact"] }));
});