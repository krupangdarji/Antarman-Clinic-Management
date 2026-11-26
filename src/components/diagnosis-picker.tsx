import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandInput, CommandList, CommandGroup, CommandItem } from "@/components/ui/command";
import { DIAGNOSES } from "@/lib/psychiatry";

export function DiagnosisPicker({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const choose = (text: string) => { onChange(text); setOpen(false); setSearch(""); };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" role="combobox" aria-label={label} aria-expanded={open} className="h-auto min-h-9 w-full justify-between whitespace-normal text-left font-normal">
          <span>{value || "Select code or custom diagnosis"}</span><ChevronsUpDown className="h-4 w-4 shrink-0" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(440px,90vw)] p-0">
        <Command>
          <CommandInput placeholder="Search ICD-10 / ICD-11 or custom text…" value={search} onValueChange={setSearch} />
          <CommandList>
            {search.trim() && <CommandGroup heading="Custom diagnosis"><CommandItem value={search.trim()} onSelect={() => choose(search.trim())}>Use “{search.trim()}”</CommandItem></CommandGroup>}
            {["ICD-10", "ICD-11"].map((system) => (
              <CommandGroup key={system} heading={system}>
                {DIAGNOSES.filter((row) => row[0] === system).map(([classification, code, name]) => {
                  const text = `${classification} ${code} — ${name}`;
                  return <CommandItem key={text} value={text} onSelect={() => choose(text)}><Check className={`mr-2 h-4 w-4 ${value === text ? "opacity-100" : "opacity-0"}`} />{code} — {name}</CommandItem>;
                })}
              </CommandGroup>
            ))}
            <CommandItem value="Clear diagnosis" onSelect={() => choose("")}>Clear diagnosis</CommandItem>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}