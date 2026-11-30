import { useId } from "react";
import { CheckCheck, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { INSIGHT_DESCRIPTIONS, MSE_OPTIONS, normalMse, setMseFinding, type MentalStatusExam } from "@/lib/psychiatry";

export function MentalStatusFields({ value, onChange }: { value: MentalStatusExam; onChange: (value: MentalStatusExam) => void }) {
  const id = useId();
  return (
    <fieldset className="min-w-0 space-y-4 border-t pt-5">
      <legend className="font-serif text-lg font-semibold">Mental Status Examination</legend>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" className="h-auto whitespace-normal text-left" onClick={() => onChange(normalMse(value))}><CheckCheck className="mr-2 h-4 w-4 shrink-0" />Normal / Unremarkable MSE</Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => onChange({})}><RotateCcw className="mr-2 h-4 w-4" />Clear All</Button>
      </div>
      <TooltipProvider delayDuration={200}><div className="grid min-w-0 gap-5 lg:grid-cols-2">
        {Object.entries(MSE_OPTIONS).map(([category, options]) => (
          <fieldset key={category} className="min-w-0 space-y-2"><legend className="text-sm font-semibold">{category === "Mood & Affect" ? "Mood & Affect" : category === "Thought Stream/Form/Content" ? "Thought (Stream, Form & Content)" : category}</legend>
            {category === "Mood & Affect" && <div className="space-y-2 pb-2"><Label htmlFor={`${id}-mood`}>Subjective Mood (Patient's words)</Label><Input id={`${id}-mood`} value={value["Subjective Mood"]?.[0] ?? ""} onChange={(e) => onChange({ ...value, "Subjective Mood": e.target.value ? [e.target.value] : [] })} /><p className="text-sm font-medium">Objective Affect</p></div>}
            {category === "Insight" || category === "Judgment" ? <RadioGroup aria-label={category} value={value[category]?.[0] ?? ""} onValueChange={(option) => onChange(setMseFinding(value, category, option, true))} className="flex flex-wrap gap-x-4 gap-y-2">
              {options.map((option, index) => {
                const optionId = `${id}-${category}-${index}`;
                const control = <label htmlFor={optionId} className="flex items-center gap-2 text-sm"><RadioGroupItem id={optionId} value={option} />{option}</label>;
                return category === "Insight" ? <Tooltip key={option}><TooltipTrigger asChild>{control}</TooltipTrigger><TooltipContent className="max-w-64">{INSIGHT_DESCRIPTIONS[option]}</TooltipContent></Tooltip> : <span key={option}>{control}</span>;
              })}
            </RadioGroup> : <div className="flex flex-wrap gap-x-4 gap-y-2">
              {options.map((option) => {
                const selected = value[category] ?? [];
                return <label key={option} className="flex min-w-0 items-start gap-2 break-words text-sm"><Checkbox className="mt-0.5 shrink-0" checked={selected.includes(option)} onCheckedChange={(checked) => onChange(setMseFinding(value, category, option, checked === true))} />{option}</label>;
              })}
              {category === "Appearance & Behavior" && selectedLegacy(value[category], options).map((option) => <label key={option} className="flex items-center gap-2 text-sm"><Checkbox checked onCheckedChange={() => onChange(setMseFinding(value, category, option, false))} />{option}</label>)}
            </div>}
          </fieldset>
        ))}
      </div></TooltipProvider>
      <div className="space-y-2"><Label htmlFor={`${id}-notes`}>Additional MSE Notes</Label><Textarea id={`${id}-notes`} rows={3} value={value["Additional MSE Notes"]?.[0] ?? ""} onChange={(e) => onChange({ ...value, "Additional MSE Notes": e.target.value ? [e.target.value] : [] })} /></div>
    </fieldset>
  );
}

function selectedLegacy(selected: string[] = [], options: readonly string[]) {
  return selected.filter((option) => !options.includes(option));
}