"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu } from 'lucide-react';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import React from 'react';
import Image from 'next/image';

const navLinks = [
  { href: '/', label: 'Home' },
  { href: '/about', label: 'About' },
  { href: '/gallery', label: 'Gallery' },
  { href: '/contact', label: 'Contact Us' },
];

export function Header() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = React.useState(false);

  const NavItems = () => (
    <>
      {navLinks.map((link) => (
        <Button key={link.href} variant="ghost" asChild>
          <Link
            href={link.href}
            className={cn(
              'transition-colors hover:text-amber-700 dark:hover:text-amber-300',
              pathname === link.href
                ? 'font-semibold text-amber-700 dark:text-amber-300'
                : 'text-muted-foreground'
            )}
            onClick={() => setIsOpen(false)}
          >
            {link.label}
          </Link>
        </Button>
      ))}
    </>
  );

  return (
    <header className="nysh-header sticky top-0 z-50 w-full border-b border-slate-200/70 bg-white/90 backdrop-blur-xl dark:border-white/10 dark:bg-slate-950/90">
      <div className="container flex h-[4.5rem] items-center">
        <Link href="/" className="mr-6 flex items-center space-x-2 group">
          <div className="relative h-9 w-9 overflow-hidden rounded-full border border-amber-600/30 shadow-sm transition-transform duration-500 group-hover:rotate-6 group-hover:scale-105">
            <Image
              src="/logo11.png"
              alt="NYSH Logo"
              width={36}
              height={36}
              className="h-full w-full object-cover"
            />
          </div>
          <span className="font-bold font-headline text-xl tracking-[0.12em] transition-colors group-hover:text-accent">NYSH</span>
        </Link>
        <div className="hidden flex-1 items-center justify-end space-x-2 md:flex">
          <nav className="flex items-center space-x-1">
            <NavItems />
          </nav>
          <ThemeToggle />
        </div>
        <div className="flex flex-1 items-center justify-end md:hidden">
          <ThemeToggle />
          <Sheet open={isOpen} onOpenChange={setIsOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon">
                <Menu />
                <span className="sr-only">Open Menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="right">
              <nav className="flex flex-col items-start space-y-4 pt-8">
                <NavItems />
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
