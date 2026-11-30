import {
  BookOpen,
  Calculator,
  Code2,
  Cpu,
  FlaskConical,
  Languages,
  PenTool,
  Target,
} from 'lucide-react';
import { DomainIconKey } from '../types/system';

interface DomainIconProps {
  icon: DomainIconKey;
  className?: string;
}

export function DomainIcon({ icon, className = 'w-5 h-5' }: DomainIconProps) {
  switch (icon) {
    case 'code':
      return <Code2 className={className} />;
    case 'calculator':
      return <Calculator className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'languages':
      return <Languages className={className} />;
    case 'cpu':
      return <Cpu className={className} />;
    case 'flask':
      return <FlaskConical className={className} />;
    case 'pen':
      return <PenTool className={className} />;
    case 'target':
      return <Target className={className} />;
  }
}
