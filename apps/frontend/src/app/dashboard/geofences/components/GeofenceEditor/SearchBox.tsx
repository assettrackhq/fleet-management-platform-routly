import { Loader2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, SearchInput } from '@/components/ui';
import { useDebouncedSearch } from '@/hooks';
import { type GeocodeResult, searchAddress } from '@/lib/api';
import { SEARCH_MIN_LENGTH } from '@/lib/constants';
import { cn } from '@/lib/utils';

interface SearchBoxProps {
  onSelect: (lat: number, lon: number) => void;
  className?: string;
}

export function SearchBox({ onSelect, className }: SearchBoxProps) {
  const { t } = useTranslation();
  const { value: query, setValue: setQuery, debounced } = useDebouncedSearch();
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  // True from a keystroke until its settled value has been searched. Picking a
  // result rewrites the box too, and that must not search for the name again.
  const searchOnSettleRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const searchLocation = useCallback(async (searchQuery: string) => {
    if (searchQuery.length < SEARCH_MIN_LENGTH) {
      abortRef.current?.abort();
      setIsLoading(false);
      setResults([]);
      return;
    }

    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    try {
      // Nominatim through `lib/api`: the transport, validation and logging
      // live there, beside every other request. No session goes with it —
      // the bearer token belongs to the API, not to OpenStreetMap.
      const results = await searchAddress(searchQuery, { signal: controller.signal });

      if (requestId !== requestIdRef.current) return;
      setResults(results);
    } catch {
      // `searchAddress` answers [] for aborts and failures and logs them at
      // the transport; whatever reaches here is unexpected, and an empty list
      // is still the right answer for the box.
      if (requestId === requestIdRef.current) {
        setResults([]);
      }
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!searchOnSettleRef.current) return;
    searchOnSettleRef.current = false;
    searchLocation(debounced);
  }, [debounced, searchLocation]);

  const handleClear = () => {
    searchOnSettleRef.current = false;
    abortRef.current?.abort();
    setQuery('');
    setResults([]);
    setIsOpen(false);
    setIsLoading(false);
  };

  const handleInputChange = (value: string) => {
    // The field's own clear button reports an empty string.
    if (value === '') {
      handleClear();
      return;
    }
    searchOnSettleRef.current = true;
    setQuery(value);
    setIsOpen(true);
    if (value.length < SEARCH_MIN_LENGTH) {
      setResults([]);
      setIsLoading(false);
    }
  };

  const handleSelect = (result: GeocodeResult) => {
    searchOnSettleRef.current = false;
    setQuery(result.name);
    setIsOpen(false);
    setResults([]);
    onSelect(result.lat, result.lon);
  };

  return (
    <div className={cn('relative', className)}>
      <div className="relative">
        <SearchInput
          value={query}
          onValueChange={handleInputChange}
          onFocus={() => results.length > 0 && setIsOpen(true)}
          placeholder={t('geofences.searchAddress')}
        />
        {isLoading && (
          <Loader2 className="absolute right-9 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin" />
        )}
      </div>

      {isOpen && results.length > 0 && (
        <Card className="absolute top-full left-0 right-0 mt-1 shadow-lg z-50 max-h-60 overflow-y-auto gap-0">
          {results.map((result) => (
            <Button
              variant="outline"
              className="w-full"
              // The geocoder has no ids; a place is its coordinates and its
              // full address, and two results never share both.
              key={`${result.lat},${result.lon}:${result.displayName}`}
              onClick={() => handleSelect(result)}
            >
              <div className="font-medium truncate">{result.name}</div>
              <div className="text-xs text-muted-foreground truncate">{result.displayName}</div>
            </Button>
          ))}
        </Card>
      )}
    </div>
  );
}
