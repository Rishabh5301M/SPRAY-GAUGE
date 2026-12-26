import { SunlitHeroBanner } from "@/components/scan/SunlitHeroBanner";
import { LabelScannerClient } from "@/components/scan/LabelScannerClient";

export default function ScanPage() {
  return (
    <div className="space-y-6">
      <SunlitHeroBanner />
      <LabelScannerClient />
    </div>
  );
}
