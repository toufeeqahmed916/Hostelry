import { useBrand } from '../../contexts/BrandContext';
import HostelryLogo from './HostelryLogo';

// The hostel's own logo when it has one, otherwise the Hostelry mark.
export default function BrandMark({ className = 'w-10 h-10', rounded = 'rounded-lg' }: { className?: string; rounded?: string }) {
  const { brand } = useBrand();
  return brand.logoUrl ? (
    <img src={brand.logoUrl} alt={brand.name} className={`${className} ${rounded} object-contain bg-white`} />
  ) : (
    <HostelryLogo className={className} title={brand.name} />
  );
}
