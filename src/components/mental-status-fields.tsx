import { Checkbox } from "@/components/ui/checkbox";
import { MSE_OPTIONS, type MentalStatusExam } from "@/lib/psychiatry";

export function MentalStatusFields({ value, onChange }: { value: MentalStatusExam; onChange: (value: MentalStatusExam) => void }) {
  return (
    <fieldset className="space-y-4 border-t pt-5">
      <legend className="font-serif text-lg font-semibold">Mental Status Examination</legend>
      <div className="grid gap-5 lg:grid-cols-2">
        {Object.entries(MSE_OPTIONS).map(([category, options]) => (
          <fieldset key={category} className="space-y-2"><legend className="text-sm font-semibold">{category}</legend>
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              {options.map((option) => {
                const selected = value[category] ?? [];
                return <label key={option} className="flex items-center gap-2 text-sm"><Checkbox checked={selected.includes(option)} onCheckedChange={(checked) => onChange({ ...value, [category]: checked ? category === "Insight" ? [option] : [...selected, option] : selected.filter((item) => item !== option) })} />{option}</label>;
              })}
            </div>
          </fieldset>
        ))}
      </div>
    </fieldset>
  );
}