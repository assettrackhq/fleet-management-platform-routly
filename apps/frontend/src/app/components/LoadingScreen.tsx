import { LogoMark, Spinner } from '@/components/ui';

export function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-4">
        <LogoMark className="size-10 text-accent" />
        <Spinner />
      </div>
    </div>
  );
}
