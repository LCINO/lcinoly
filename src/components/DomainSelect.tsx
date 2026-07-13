import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import {
  useCustomDomains,
  DEFAULT_DOMAIN_VALUE,
  domainIdToSelectValue,
  selectValueToDomainId,
} from "@/hooks/use-custom-domains";
import { useDefaultShortDomain } from "@/hooks/use-default-short-domain";

type Props = {
  id?: string;
  label?: string;
  value: string | null;
  onChange: (domainId: string | null) => void;
  disabled?: boolean;
  helperText?: string;
};

/**
 * Domain <Select> for link/bio ownership. Always offers a "Default"
 * option representing `domain_id = null`. User's own custom_domains
 * appear below; unverified ones are visible but disabled with an inline
 * "Not verified yet" hint.
 */
export function DomainSelect({
  id,
  label = "Domain",
  value,
  onChange,
  disabled,
  helperText,
}: Props) {
  const { domains, loading } = useCustomDomains();
  const { domain: defaultDomain } = useDefaultShortDomain();
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Select
        value={domainIdToSelectValue(value)}
        onValueChange={(v) => onChange(selectValueToDomainId(v))}
        disabled={disabled || loading}
      >
        <SelectTrigger id={id} className="h-11 rounded-lg">
          <SelectValue placeholder="Choose a domain" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={DEFAULT_DOMAIN_VALUE}>
            Default (lcinoly.lovable.app)
          </SelectItem>
          {domains.map((d) => {
            const verified = d.verification_status === "verified";
            return (
              <SelectItem
                key={d.id}
                value={d.id}
                disabled={!verified}
                className={verified ? undefined : "opacity-60"}
              >
                <span className="flex items-center gap-2">
                  <span>{d.domain}</span>
                  {d.is_primary && (
                    <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                      Primary
                    </span>
                  )}
                  {!verified && (
                    <span className="text-xs text-muted-foreground">
                      Not verified yet
                    </span>
                  )}
                </span>
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>
      {helperText && (
        <p className="text-xs text-muted-foreground">{helperText}</p>
      )}
    </div>
  );
}
