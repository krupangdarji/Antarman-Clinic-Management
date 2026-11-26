import { useState } from "react";
import { CalendarIcon, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { localDateKey } from "@/lib/dashboard";
import { formatDisplayDate } from "@/lib/clinic-queries";

export function ClinicDatePicker({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  const [open, setOpen] = useState(false);
  const selected = value ? new Date(`${value}T12:00:00`) : undefined;
  return (
    <div className="flex items-center gap-1">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild><Button type="button" variant="outline" aria-label={label} className="justify-start font-normal"><CalendarIcon className="h-4 w-4" />{value ? formatDisplayDate(value) : "Choose date"}</Button></PopoverTrigger>
        <PopoverContent className="w-auto p-0 pointer-events-auto" align="start"><Calendar mode="single" selected={selected} onSelect={(date) => { onChange(date ? localDateKey(date) : ""); setOpen(false); }} /></PopoverContent>
      </Popover>
      {value && <Button type="button" variant="ghost" size="icon" aria-label={`Clear ${label}`} onClick={() => onChange("")}><X className="h-4 w-4" /></Button>}
    </div>
  );
}