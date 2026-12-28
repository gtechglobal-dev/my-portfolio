import { Building2, X } from 'lucide-react';
import { normalizeSchoolLogos } from '../lib/schoolLogos';

export default function SchoolLogos({
  logos,
  size = 'md',
  alt = 'School logo',
  className = '',
  removable = false,
  onRemove,
}: {
  logos?: unknown;
  size?: 'sm' | 'md' | 'lg';
  alt?: string;
  className?: string;
  removable?: boolean;
  onRemove?: (index: number) => void;
}) {
  const items = normalizeSchoolLogos(logos);
  const classes = `sm-logo-stack sm-logo-stack-${size}${className ? ` ${className}` : ''}`;
  if (!items.length) {
    return (
      <span className={`${classes} sm-logo-stack-fallback`} role="img" aria-label={alt}>
        <span className="sm-logo-stack-item">
          <Building2 />
        </span>
      </span>
    );
  }
  return (
    <span className={classes} role="group" aria-label={items.length > 1 ? `${alt}s` : alt}>
      {items.map((src, index) => (
        <span key={`${index}-${src.slice(-24)}`} className="sm-logo-stack-item">
          <img src={src} alt={`${alt} ${index + 1}`} />
          {removable && onRemove ? (
            <button
              type="button"
              className="sm-logo-stack-remove"
              onClick={() => onRemove(index)}
              aria-label={`Remove logo ${index + 1}`}
              title="Remove logo"
            >
              <X />
            </button>
          ) : null}
        </span>
      ))}
    </span>
  );
}
