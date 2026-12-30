import {
  Briefcase,
  Building,
  Building2,
  FileText,
  GraduationCap,
  Layers,
  LifeBuoy,
  Package,
  UserPlus,
  Users,
  type LucideProps,
} from 'lucide-react';

const ICON_MAP: Record<string, React.ComponentType<LucideProps>> = {
  Users,
  UserPlus,
  Building,
  Building2,
  Briefcase,
  Package,
  FileText,
  LifeBuoy,
  GraduationCap,
  Layers,
};

export function DynamicIcon({
  name,
  className = 'h-4 w-4',
}: {
  name: string;
  className?: string;
}) {
  const Icon = ICON_MAP[name] ?? Layers;
  return <Icon className={className} />;
}
