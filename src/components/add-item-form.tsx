'use client';

import { useState, useCallback } from 'react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Loader2, Plus } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { suggestItems } from '@/ai/flows/suggest-items';
import { Card, CardContent } from '@/components/ui/card';
import { useAuth } from '@/hooks/use-auth';

// Simple debounce function
function debounce<F extends (...args: any[]) => any>(func: F, waitFor: number) {
  let timeout: ReturnType<typeof setTimeout> | null = null;
  return (...args: Parameters<F>): Promise<ReturnType<F>> =>
    new Promise(resolve => {
      if (timeout) {
        clearTimeout(timeout);
      }
      timeout = setTimeout(() => resolve(func(...args)), waitFor);
    });
}

export function AddItemForm({ listId }: { listId: string }) {
  const { user } = useAuth();
  const [itemName, setItemName] = useState('');
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const { toast } = useToast();

  const getSuggestions = useCallback(
    async (text: string) => {
      if (text.length < 2) {
        setSuggestions([]);
        return;
      }
      setIsSuggesting(true);
      try {
        const result = await suggestItems({ partialItemName: text });
        setSuggestions(result.suggestions.slice(0, 5)); // Limit to 5 suggestions
      } catch (error) {
        console.error('Błąd podczas pobierania sugestii:', error);
        setSuggestions([]);
      } finally {
        setIsSuggesting(false);
      }
    },
    []
  );

  const debouncedGetSuggestions = useCallback(debounce(getSuggestions, 300), [getSuggestions]);


  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newText = e.target.value;
    setItemName(newText);
    debouncedGetSuggestions(newText);
  };

  const handleSuggestionClick = (suggestion: string) => {
    setItemName(suggestion);
    setSuggestions([]);
    document.getElementById('add-item-input')?.focus();
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim() || !user) return;

    setLoading(true);
    try {
      await addDoc(collection(db, 'items'), {
        name: itemName,
        listId: listId,
        purchased: false,
        createdAt: serverTimestamp(),
        addedBy: user.uid,
      });
      setItemName('');
      setSuggestions([]);
    } catch (error) {
      console.error(error);
      toast({
        variant: 'destructive',
        title: 'Błąd',
        description: 'Nie udało się dodać produktu.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative">
      <form onSubmit={handleAddItem} className="flex gap-2">
        <Input
          id="add-item-input"
          placeholder="np. Mleko, Chleb, Jajka..."
          value={itemName}
          onChange={handleInputChange}
          autoComplete="off"
          className="text-lg h-12"
        />
        <Button type="submit" disabled={loading || !itemName.trim()} size="lg" className="bg-accent text-accent-foreground hover:bg-accent/90">
          {loading ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <Plus className="h-5 w-5" />
          )}
          <span className="sr-only">Dodaj produkt</span>
        </Button>
      </form>
      { (suggestions.length > 0 || isSuggesting) && (
        <Card className="absolute z-10 w-full mt-2 shadow-lg">
            <CardContent className="p-2">
                {isSuggesting && suggestions.length === 0 ? (
                    <div className="p-2 text-sm text-muted-foreground flex items-center">
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Myślenie...
                    </div>
                ) : (
                    <ul className="space-y-1">
                        {suggestions.map((s, i) => (
                            <li key={i}>
                                <button onClick={() => handleSuggestionClick(s)} className="w-full text-left p-2 rounded-md hover:bg-secondary text-sm">
                                    {s}
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </CardContent>
        </Card>
      )}
    </div>
  );
}
