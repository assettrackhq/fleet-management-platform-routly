import { LOGO_MIME_TYPES, MAX_LOGO_BYTES } from '@routly/shared';
import { ImageIcon, Loader2, Trash2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { buttonVariants, DeleteConfirmModal, Label } from '@/components/ui';
import { useDeleteLogo, useUploadLogo } from '@/hooks';
import { getApiStaticUrl } from '@/lib/api/client';
import { cn } from '@/lib/utils';

interface LogoUploaderProps {
  logoUrl?: string;
  className?: string;
}

// Both agree with the server. The list leaves out `image/svg+xml`, which
// the upload handler refuses as stored XSS.
const MAX_FILE_SIZE = MAX_LOGO_BYTES;
const ACCEPTED_TYPES: readonly string[] = LOGO_MIME_TYPES;

export function LogoUploader({ logoUrl, className }: LogoUploaderProps) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const uploadLogo = useUploadLogo();
  const deleteLogo = useDeleteLogo();
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ACCEPTED_TYPES.includes(file.type)) {
      toast.error(t('settings.branding.logoBadType'));
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      toast.error(t('settings.branding.logoTooLarge'));
      return;
    }

    try {
      await uploadLogo.mutateAsync(file);
      toast.success(t('settings.branding.logoUploaded'));
    } catch {
      toast.error(t('settings.branding.logoUploadFailed'));
    }

    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  const handleDelete = async () => {
    try {
      await deleteLogo.mutateAsync();
      toast.success(t('settings.branding.logoDeleted'));
    } catch {
      toast.error(t('settings.branding.logoDeleteFailed'));
    }
    setConfirmingDelete(false);
  };

  const isLoading = uploadLogo.isPending || deleteLogo.isPending;

  return (
    <div className={cn('space-y-3', className)}>
      <Label>{t('settings.branding.logo')}</Label>

      <div className="flex items-center gap-4">
        <div
          className={cn(
            'w-24 h-24 rounded-md border-2 border-dashed border-border',
            'flex items-center justify-center bg-muted/50 overflow-hidden'
          )}
        >
          {logoUrl ? (
            <img
              src={getApiStaticUrl(logoUrl)}
              alt={t('settings.branding.logoAlt')}
              className="w-full h-full object-contain p-2"
            />
          ) : (
            <ImageIcon className="w-8 h-8 text-muted-foreground" />
          )}
        </div>

        <div className="flex flex-col gap-2">
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPTED_TYPES.join(',')}
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={isLoading}
            className={buttonVariants({ size: 'sm' })}
          >
            {uploadLogo.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Upload className="w-4 h-4" />
            )}
            {t('settings.branding.upload')}
          </button>

          {logoUrl && (
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              disabled={isLoading}
              className={buttonVariants({ variant: 'outline', size: 'sm' })}
            >
              {deleteLogo.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4" />
              )}
              {t('settings.branding.delete')}
            </button>
          )}
        </div>
      </div>

      <p className="text-xs text-muted-foreground">{t('settings.branding.logoHint')}</p>

      <DeleteConfirmModal
        isOpen={confirmingDelete}
        onClose={() => setConfirmingDelete(false)}
        onConfirm={() => void handleDelete()}
        title={t('settings.branding.deleteLogoTitle')}
        message={t('settings.branding.deleteLogoMessage')}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        isLoading={deleteLogo.isPending}
      />
    </div>
  );
}
