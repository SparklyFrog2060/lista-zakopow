'use client';

import { useState, useEffect, useCallback } from 'react';
import type { ShoppingList, UserProfile } from '@/types';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Send } from 'lucide-react';
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  updateDoc,
  arrayUnion,
  limit,
  startAt,
  endAt,
  orderBy,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Card, CardContent } from '@/components/ui/card';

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


interface ShareListDialogProps {
  list: ShoppingList;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
}

export function ShareListDialog({
  list,
  isOpen,
  setIsOpen,
}: ShareListDialogProps) {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<UserProfile[]>([]);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const { toast } = useToast();
  
  const getSuggestions = useCallback(async (text: string) => {
    if (text.length < 2) {
      setSuggestions([]);
      return;
    }
    setIsSuggesting(true);
    try {
      const usersRef = collection(db, 'users');
      const q = query(
        usersRef,
        orderBy('email'),
        startAt(text),
        endAt(text + '\uf8ff'),
        limit(5)
      );
      const querySnapshot = await getDocs(q);
      const users = querySnapshot.docs.map(doc => doc.data() as UserProfile);
      setSuggestions(users);

    } catch (error) {
      console.error('Błąd podczas pobierania sugestii email:', error);
      setSuggestions([]);
    } finally {
      setIsSuggesting(false);
    }
  }, []);

  const debouncedGetSuggestions = useCallback(debounce(getSuggestions, 300), [getSuggestions]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newText = e.target.value;
    setEmail(newText);
    debouncedGetSuggestions(newText);
  };
  
  const handleSuggestionClick = (suggestion: UserProfile) => {
    setEmail(suggestion.email);
    setSuggestions([]);
  };

  const handleShare = async () => {
    if (!email.trim()) return;

    setLoading(true);
    setSuggestions([]);
    try {
      // Find user by email
      const usersRef = collection(db, 'users');
      const q = query(usersRef, where('email', '==', email));
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        toast({
          variant: 'destructive',
          title: 'Nie znaleziono użytkownika',
          description: 'Brak użytkownika zarejestrowanego pod tym adresem email.',
        });
        return;
      }

      const userDoc = querySnapshot.docs[0];
      const newCollaboratorId = userDoc.id;

      if (list.collaborators.includes(newCollaboratorId)) {
        toast({
          variant: 'default',
          title: 'Już jest współpracownikiem',
          description: 'Ten użytkownik ma już dostęp do listy.',
        });
        return;
      }

      // Add user to collaborators
      const listRef = doc(db, 'shoppingLists', list.id);
      await updateDoc(listRef, {
        collaborators: arrayUnion(newCollaboratorId),
      });

      toast({
        title: 'Lista udostępniona!',
        description: `${email} może teraz współpracować przy tej liście.`,
      });
      setEmail('');
      setIsOpen(false);
    } catch (error) {
      console.error('Błąd podczas udostępniania listy:', error);
      toast({
        variant: 'destructive',
        title: 'Błąd',
        description: 'Nie udało się udostępnić listy.',
      });
    } finally {
      setLoading(false);
    }
  };
  
   // Reset state when dialog opens/closes
  useEffect(() => {
    if (!isOpen) {
      setEmail('');
      setSuggestions([]);
      setLoading(false);
      setIsSuggesting(false);
    }
  }, [isOpen]);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Udostępnij "{list.name}"</DialogTitle>
          <DialogDescription>
            Wpisz adres email osoby, której chcesz udostępnić tę listę.
            Będzie mogła dodawać, usuwać i odznaczać produkty.
          </DialogDescription>
        </DialogHeader>
        <div className="relative">
          <div className="flex gap-2 py-4">
            <Input
              type="email"
              placeholder="znajomy@example.com"
              value={email}
              onChange={handleInputChange}
            />
            <Button onClick={handleShare} disabled={loading} className="bg-accent text-accent-foreground hover:bg-accent/90">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </Button>
          </div>
           { (suggestions.length > 0 || isSuggesting) && (
            <Card className="absolute z-10 w-full mt-[-1rem] shadow-lg">
                <CardContent className="p-2">
                    {isSuggesting && suggestions.length === 0 ? (
                        <div className="p-2 text-sm text-muted-foreground flex items-center">
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Szukanie...
                        </div>
                    ) : (
                        <ul className="space-y-1">
                            {suggestions.map((s, i) => (
                                <li key={i}>
                                    <button onClick={() => handleSuggestionClick(s)} className="w-full text-left p-2 rounded-md hover:bg-secondary text-sm">
                                        {s.email}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </CardContent>
            </Card>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setIsOpen(false)}>
            Gotowe
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
