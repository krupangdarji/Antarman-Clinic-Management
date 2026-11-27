import { useState } from "react";
import { Stethoscope } from "lucide-react";

export function ClinicLogo({ src, className = "h-16 w-16 shrink-0 rounded-md border object-cover", alt = "Antarman Clinic logo" }: { src: string; className?: string; alt?: string }) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  return src && failedSource !== src ? (
    <img src={src} alt={alt} crossOrigin="anonymous" onError={() => setFailedSource(src)} className={className} />
  ) : (
    <span role="img" aria-label={alt} className={`${className} inline-flex items-center justify-center bg-accent text-primary`}><Stethoscope className="h-6 w-6" /></span>
  );
}