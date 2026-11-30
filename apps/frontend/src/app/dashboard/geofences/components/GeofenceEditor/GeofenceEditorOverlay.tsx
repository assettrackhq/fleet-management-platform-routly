import { useCallback, useState } from 'react';
import { createPortal } from 'react-dom';
import { useResetOnChange } from '@/hooks/useResetOnChange';
import { DrawingToolbar } from './DrawingToolbar';
import { StepDetails } from './StepDetails';
import { StepMapDrawing } from './StepMapDrawing';
import { StepTypeSelect } from './StepTypeSelect';
import type { EditorStep, GeofenceEditorProps, GeofenceGeometry, GeofenceType } from './types';

export function GeofenceEditorOverlay({
  isOpen,
  onClose,
  initialType = 'CIRCLE',
  initialGeometry,
  onSave,
}: GeofenceEditorProps) {
  const [step, setStep] = useState<EditorStep>('type-select');
  const [selectedType, setSelectedType] = useState<GeofenceType>(initialType);
  const [geometry, setGeometry] = useState<GeofenceGeometry | null>(null);

  // Reset state when modal opens/closes
  useResetOnChange([isOpen, initialType, initialGeometry], () => {
    if (!isOpen) return;
    setSelectedType(initialType);
    setStep(initialGeometry ? 'drawing' : 'type-select');
    setGeometry(null);
  });

  // Handle type selection and proceed to drawing
  const handleTypeSelect = useCallback((type: GeofenceType) => {
    setSelectedType(type);
    setStep('drawing');
  }, []);

  // Handle drawing complete
  const handleDrawingComplete = useCallback((geo: GeofenceGeometry) => {
    setGeometry(geo);
    setStep('details');
  }, []);

  // Handle back navigation
  const handleBack = useCallback(() => {
    if (step === 'drawing') {
      setStep('type-select');
    } else if (step === 'details') {
      setStep('drawing');
    }
  }, [step]);

  // Handle edit geometry (go back to drawing)
  const handleEditGeometry = useCallback(() => {
    setStep('drawing');
  }, []);

  // Handle confirm and save
  const handleConfirm = useCallback(() => {
    if (geometry) {
      onSave(geometry);
      onClose();
    }
  }, [geometry, onSave, onClose]);

  // Don't render if not open
  if (!isOpen) return null;

  // Into <body>, like the dialog it opens over: `ModalShell` portals there, so
  // an overlay left in the page would sit under it at the same z-index.
  return createPortal(
    <div className="fixed inset-0 z-50 bg-background flex flex-col">
      <DrawingToolbar step={step} type={selectedType} onBack={handleBack} onClose={onClose} />

      <div className="flex-1 overflow-hidden">
        {step === 'type-select' && (
          <StepTypeSelect selectedType={selectedType} onTypeSelect={handleTypeSelect} />
        )}

        {step === 'drawing' && (
          <StepMapDrawing
            type={selectedType}
            initialGeometry={(geometry ?? initialGeometry) as GeofenceGeometry | undefined}
            onComplete={handleDrawingComplete}
          />
        )}

        {step === 'details' && geometry && (
          <StepDetails
            geometry={geometry}
            onEditGeometry={handleEditGeometry}
            onConfirm={handleConfirm}
            onCancel={onClose}
          />
        )}
      </div>
    </div>,
    document.body
  );
}
