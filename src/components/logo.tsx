import { ShoppingCart } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("flex items-center gap-2 text-foreground", className)}>
      <div className="bg-primary/20 p-2 rounded-lg">
        <ShoppingCart className="h-6 w-6 text-primary" />
      </div>
      <span className="font-bold text-xl font-headline">ListaWspólna</span>
    </Link>
  );
}
