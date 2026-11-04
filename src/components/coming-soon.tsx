import { type LucideIcon } from "lucide-react";

export function ComingSoon({
  title,
  description,
  icon: Icon,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
}) {
  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="max-w-3xl mx-auto">
        <div className="text-center py-16 sm:py-24 bg-white rounded-2xl border border-[#E8DFD3]">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-[#F0EBE3] mb-6">
            <Icon className="w-7 h-7 text-[#B69A67]" />
          </div>
          <h2 className="font-[family-name:var(--font-playfair)] text-2xl text-[#292725] mb-2">
            {title}
          </h2>
          <p className="text-sm text-[#82786E] max-w-md mx-auto px-4">
            {description}
          </p>
          <p className="text-xs text-[#C8BCAF] mt-6 uppercase tracking-wider">
            Próximamente
          </p>
        </div>
      </div>
    </div>
  );
}
