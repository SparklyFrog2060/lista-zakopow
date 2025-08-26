'use client';

import { useState, useEffect } from 'react';
import type { ShoppingList, Item } from '@/types';
import { useAuth } from '@/hooks/use-auth';
import {
  collection,
  onSnapshot,
  query,
  doc,
  updateDoc,
  deleteDoc,
  where,
  getDocs,
  writeBatch
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Loader2, Trash2, Share2, Users, AlertTriangle } from 'lucide-react';
import { AddItemForm } from './add-item-form';
import { ShareListDialog } from './share-list-dialog';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';

export function ListClient({ listId }: { listId: string }) {
  const { user } = useAuth();
  const [list, setList] = useState<ShoppingList | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isShareOpen, setShareOpen] = useState(false);

  useEffect(() => {
    if (!user) {
      return;
    }

    const listRef = doc(db, 'shoppingLists', listId);
    const listUnsubscribe = onSnapshot(listRef, (docSnap) => {
      if (docSnap.exists()) {
        const listData = { id: docSnap.id, ...docSnap.data() } as ShoppingList;
        if (listData.collaborators.includes(user.uid)) {
          setList(listData);
          setError(null);
        } else {
          setList(null);
          setError("Nie masz uprawnień, aby wyświetlić tę listę.");
        }
      } else {
        setList(null);
        setError('Ta lista zakupów nie istnieje.');
      }
      setLoading(false);
    }, (err) => {
        console.error("Błąd podczas pobierania listy:", err);
        setError("Nie udało się załadować listy zakupów.");
        setLoading(false);
    });

    return () => listUnsubscribe();

  }, [listId, user]);


  useEffect(() => {
    if (!user || !list) {
      setItems([]);
      return;
    }

    const itemsQuery = query(
      collection(db, 'items'),
      where('listId', '==', list.id)
    );

    const itemsUnsubscribe = onSnapshot(itemsQuery, (snapshot) => {
      const itemsData = snapshot.docs.map(
        (doc) => ({ id: doc.id, ...doc.data() } as Item)
      );
      itemsData.sort((a, b) => {
        const aDate = a.createdAt?.toDate() || new Date(0);
        const bDate = b.createdAt?.toDate() || new Date(0);
        return aDate.getTime() - bDate.getTime();
      });
      setItems(itemsData);
    }, (error) => {
      console.error("Błąd podczas pobierania produktów:", error);
    });

    return () => itemsUnsubscribe();
  }, [user, list]);

  const checkAndArchiveList = async (updatedItems: Item[]) => {
    if (!list) return;
    const allPurchased = updatedItems.length > 0 && updatedItems.every(item => item.purchased);
    const listRef = doc(db, 'shoppingLists', list.id);
    
    if (allPurchased && !list.archived) {
      await updateDoc(listRef, { archived: true });
    } else if (!allPurchased && list.archived) {
      await updateDoc(listRef, { archived: false });
    }
  };

  const toggleItemPurchased = async (itemToToggle: Item) => {
    if (!list) return;
    const itemRef = doc(db, 'items', itemToToggle.id);
    const newPurchasedState = !itemToToggle.purchased;
    
    await updateDoc(itemRef, {
      purchased: newPurchasedState,
    });

    const updatedItems = items.map(item => 
      item.id === itemToToggle.id ? { ...item, purchased: newPurchasedState } : item
    );
    checkAndArchiveList(updatedItems);
  };

  const deleteItem = async (itemId: string) => {
    if (!list) return;
    const itemRef = doc(db, 'items', itemId);
    await deleteDoc(itemRef);

    const updatedItems = items.filter(item => item.id !== itemId);
    checkAndArchiveList(updatedItems);
  };
  
  if (loading) {
    return (
        <div className="text-center mt-8">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />
            <p className="text-muted-foreground mt-2">Ładowanie Twojej listy...</p>
        </div>
    );
  }

  if (error) {
      return (
        <div className="flex flex-col items-center justify-center text-center py-16 px-4">
             <Card className="max-w-md">
                <CardContent className="p-6">
                    <AlertTriangle className="h-12 w-12 text-destructive mx-auto mb-4" />
                    <h2 className="text-xl font-semibold mb-2">Brak dostępu</h2>
                    <p className="text-muted-foreground mb-6">{error}</p>
                    <Button asChild>
                        <Link href="/dashboard">Wróć do moich list</Link>
                    </Button>
                </CardContent>
            </Card>
        </div>
      )
  }

  if (!list) {
    return null; 
  }
  
  const purchasedItems = items.filter(item => item.purchased);
  const activeItems = items.filter(item => !item.purchased);

  return (
    <div>
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <Link href="/dashboard" className="text-sm text-muted-foreground hover:text-primary transition-colors">&larr; Wróć do list</Link>
              <h1 className="text-3xl font-bold tracking-tight font-headline">{list.name}</h1>
              <div className="flex items-center text-sm text-muted-foreground mt-1">
                <Users className="w-4 h-4 mr-1.5" />
                <span>Udostępniono dla {list.collaborators.length} {list.collaborators.length === 1 ? 'osoby' : list.collaborators.length < 5 ? 'osób' : 'osób'}</span>
              </div>
            </div>
            <Button variant="outline" onClick={() => setShareOpen(true)}>
                <Share2 className="mr-2 h-4 w-4" />
                Udostępnij
            </Button>
            <ShareListDialog list={list} isOpen={isShareOpen} setIsOpen={setShareOpen} />
        </div>

      <AddItemForm listId={list.id} />

      <div className="mt-8 space-y-6">
          <div>
              <h2 className="text-lg font-semibold mb-2">Do kupienia ({activeItems.length})</h2>
                {activeItems.length > 0 ? (
                  <ul className="space-y-2">
                      {activeItems.map((item) => (
                          <li key={item.id} className="flex items-center gap-4 p-3 bg-card rounded-lg shadow-sm">
                              <Checkbox
                                  id={`item-${item.id}`}
                                  checked={item.purchased}
                                  onCheckedChange={() => toggleItemPurchased(item)}
                                  className="h-6 w-6"
                              />
                              <label htmlFor={`item-${item.id}`} className={cn("flex-grow text-lg", item.purchased && "line-through text-muted-foreground")}>
                                  {item.name}
                              </label>
                              <Button variant="ghost" size="icon" onClick={() => deleteItem(item.id)} className="text-muted-foreground hover:text-destructive hover:bg-destructive/10">
                                  <Trash2 className="h-4 w-4" />
                              </Button>
                          </li>
                      ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground text-sm p-3">Nic do kupienia! Dodaj produkty powyżej.</p>
                )}
          </div>

          {purchasedItems.length > 0 && (
              <div>
                  <h2 className="text-lg font-semibold mb-2">Kupione ({purchasedItems.length})</h2>
                  <ul className="space-y-2">
                      {purchasedItems.map((item) => (
                          <li key={item.id} className="flex items-center gap-4 p-3 bg-card/60 rounded-lg">
                              <Checkbox
                                  id={`item-${item.id}`}
                                  checked={item.purchased}
                                  onCheckedChange={() => toggleItemPurchased(item)}
                                  className="h-6 w-6"
                              />
                              <label htmlFor={`item-${item.id}`} className={cn("flex-grow text-lg", item.purchased && "line-through text-muted-foreground")}>
                                  {item.name}
                              </label>
                              <Button variant="ghost" size="icon" onClick={() => deleteItem(item.id)} className="text-muted-foreground hover:text-destructive hover:bg-destructive/10">
                                  <Trash2 className="h-4 w-4" />
                              </Button>
                          </li>
                      ))}
                  </ul>
              </div>
          )}
      </div>
    </div>
  );
}
