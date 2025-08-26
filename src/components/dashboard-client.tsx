'use client';

import { useState, useEffect } from 'react';
import {
  collection,
  query,
  onSnapshot,
  addDoc,
  serverTimestamp,
  where,
  deleteDoc,
  doc,
  writeBatch,
  getDocs,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/hooks/use-auth';
import type { ShoppingList, Item } from '@/types';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

import { Input } from '@/components/ui/input';
import { PlusCircle, Loader2, List, Users, Calendar, Trash2, Archive, ShoppingBasket } from 'lucide-react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { pl } from 'date-fns/locale';
import { Progress } from '@/components/ui/progress';

interface ListWithProgress extends ShoppingList {
  itemCount: number;
  purchasedCount: number;
}


function ListCard({ list }: { list: ListWithProgress }) {
  const { toast } = useToast();

  const handleDeleteList = async (listId: string) => {
    try {
      const itemsQuery = query(collection(db, 'items'), where('listId', '==', listId));
      const itemsSnapshot = await getDocs(itemsQuery);
      const batch = writeBatch(db);
      itemsSnapshot.forEach((doc) => {
        batch.delete(doc.ref);
      });
      await batch.commit();
      
      await deleteDoc(doc(db, 'shoppingLists', listId));

      toast({ title: 'Sukces!', description: 'Lista została usunięta.' });
    } catch (error) {
      console.error('Błąd podczas usuwania listy:', error);
      toast({
        variant: 'destructive',
        title: 'Błąd',
        description: 'Nie można było usunąć listy.',
      });
    }
  };
  
  const progress = list.itemCount > 0 ? (list.purchasedCount / list.itemCount) * 100 : (list.archived ? 100 : 0);

  return (
    <Card className="hover:shadow-md hover:border-primary/50 transition-all duration-200 h-full flex flex-col relative group">
       <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="absolute top-2 right-2 z-10 h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive hover:bg-destructive/10"
            onClick={(e) => e.stopPropagation()}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Czy na pewno chcesz usunąć listę?</AlertDialogTitle>
            <AlertDialogDescription>
              Tej operacji nie można cofnąć. Spowoduje to trwałe usunięcie listy "{list.name}" i wszystkich powiązanych z nią produktów.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Anuluj</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDeleteList(list.id);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Usuń
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Link href={`/list/${list.id}`} className="flex flex-col h-full">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 font-headline text-lg pr-8">
            { list.archived ? <Archive className="h-5 w-5 text-primary" /> : <List className="h-5 w-5 text-primary" />}
            {list.name}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex-grow flex flex-col justify-end text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
                <Users className="h-4 w-4" />
                <span>{list.collaborators.length} {list.collaborators.length > 1 ? 'współpracowników' : 'współpracownik'}</span>
            </div>
            <div className="flex items-center gap-2 mt-2">
                <Calendar className="h-4 w-4" />
                <span>Utworzono {list.createdAt ? format(list.createdAt.toDate(), 'PPP', { locale: pl }) : '...'}</span>
            </div>
        </CardContent>
        <CardFooter className="flex flex-col items-start gap-2 pt-4">
            <div className="w-full">
                 <div className="flex justify-between items-center mb-1 text-xs text-muted-foreground">
                    <span>Postęp</span>
                    <span>{list.purchasedCount} / {list.itemCount}</span>
                </div>
                <Progress value={progress} className="h-2" />
            </div>
        </CardFooter>
      </Link>
    </Card>
  );
}


export function DashboardClient() {
  const { user } = useAuth();
  const [lists, setLists] = useState<ListWithProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setDialogOpen] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [isCreating, setCreating] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    setLoading(true);
    
    const listsQuery = query(
      collection(db, 'shoppingLists'),
      where('collaborators', 'array-contains', user.uid)
    );

    const unsubscribe = onSnapshot(listsQuery, async (listsSnapshot) => {
      const userLists = listsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ShoppingList));
      
      const listsWithProgress: ListWithProgress[] = await Promise.all(
        userLists.map(async (list) => {
          const itemsQuery = query(collection(db, 'items'), where('listId', '==', list.id));
          const itemsSnapshot = await getDocs(itemsQuery);
          const items = itemsSnapshot.docs.map(doc => doc.data() as Item);
          return {
            ...list,
            itemCount: items.length,
            purchasedCount: items.filter(item => item.purchased).length,
          };
        })
      );
      
      listsWithProgress.sort((a, b) => {
        const aDate = a.createdAt?.toDate() || new Date(0);
        const bDate = b.createdAt?.toDate() || new Date(0);
        return bDate.getTime() - aDate.getTime();
      });

      setLists(listsWithProgress);
      setLoading(false);
    }, (error) => {
        console.error("Błąd podczas pobierania list zakupów: ", error);
        toast({
          variant: 'destructive',
          title: 'Błąd pobierania list',
          description: 'Sprawdź połączenie lub uprawnienia.',
        });
        setLoading(false);
    });

    return () => unsubscribe();
  }, [user, toast]);

  const handleCreateList = async () => {
    if (!newListName.trim() || !user) return;
    setCreating(true);
    try {
      await addDoc(collection(db, 'shoppingLists'), {
        name: newListName,
        ownerId: user.uid,
        collaborators: [user.uid],
        createdAt: serverTimestamp(),
        archived: false,
      });
      setNewListName('');
      setDialogOpen(false);
      toast({ title: 'Sukces!', description: 'Nowa lista została utworzona.' });
    } catch (error) {
      console.error('Błąd podczas tworzenia listy:', error);
      toast({
        variant: 'destructive',
        title: 'Błąd',
        description: 'Nie można było utworzyć listy.',
      });
    } finally {
      setCreating(false);
    }
  };

  const activeLists = lists.filter(list => !list.archived);
  const archivedLists = lists.filter(list => list.archived);

  return (
    <div>
      <Dialog open={isDialogOpen} onOpenChange={setDialogOpen}>
        <DialogTrigger asChild>
          <Button className="bg-accent text-accent-foreground hover:bg-accent/90">
            <PlusCircle className="mr-2 h-4 w-4" />
            Nowa lista
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Utwórz nową listę zakupów</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Input
              placeholder="np. Tygodniowe zakupy, Przygotowania na wakacje"
              value={newListName}
              onChange={(e) => setNewListName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleCreateList()}
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDialogOpen(false)}>Anuluj</Button>
            <Button onClick={handleCreateList} disabled={isCreating} className="bg-accent text-accent-foreground hover:bg-accent/90">
              {isCreating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Utwórz
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {loading ? (
        <div className="text-center mt-8">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />
            <p className="text-muted-foreground mt-2">Ładowanie Twoich list...</p>
        </div>
      ) : lists.length > 0 ? (
        <div className="mt-8 space-y-10">
          <div>
            <h2 className="text-2xl font-bold tracking-tight font-headline mb-4">Aktywne listy</h2>
            {activeLists.length > 0 ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {activeLists.map((list) => (
                  <ListCard key={list.id} list={list} />
                ))}
              </div>
            ) : (
               <div className="text-center py-10 px-4 border-2 border-dashed rounded-lg bg-card">
                <ShoppingBasket className="mx-auto h-12 w-12 text-muted-foreground" />
                <h2 className="text-xl font-semibold mt-4">Brak aktywnych list!</h2>
                <p className="text-muted-foreground mt-2">Kliknij "Nowa lista", aby rozpocząć lub dokończ zakupy z istniejących list.</p>
              </div>
            )}
          </div>
          
          {archivedLists.length > 0 && (
            <div>
              <h2 className="text-2xl font-bold tracking-tight font-headline mb-4">Listy zarchiwizowane</h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {archivedLists.map((list) => (
                  <ListCard key={list.id} list={list} />
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="text-center py-16 px-4 border-2 border-dashed rounded-lg mt-8 bg-card">
          <ShoppingBasket className="mx-auto h-12 w-12 text-muted-foreground" />
          <h2 className="text-xl font-semibold mt-4">Jeszcze nie masz żadnych list!</h2>
          <p className="text-muted-foreground mt-2">Kliknij "Nowa lista", aby rozpocząć swoją pierwszą zakupową przygodę.</p>
        </div>
      )}
    </div>
  );
}
