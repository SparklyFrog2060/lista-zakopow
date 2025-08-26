'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { useRouter } from 'next/navigation';

import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import Link from 'next/link';
import { auth, db } from '@/lib/firebase';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';

const formSchema = z.object({
  email: z.string().email({ message: 'Proszę podać poprawny adres email.' }),
  password: z
    .string()
    .min(6, { message: 'Hasło musi mieć co najmniej 6 znaków.' }),
});

type AuthFormProps = {
  mode: 'login' | 'signup';
};

export function AuthForm({ mode }: AuthFormProps) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { toast } = useToast();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setLoading(true);
    try {
      if (mode === 'signup') {
        const userCredential = await createUserWithEmailAndPassword(
          auth,
          values.email,
          values.password
        );
        const user = userCredential.user;
        // Utwórz dokument użytkownika w Firestore
        await setDoc(doc(db, 'users', user.uid), {
          uid: user.uid,
          email: user.email,
          theme: 'system', // Domyślny motyw
        });
        toast({ title: 'Konto utworzone pomyślnie!' });
      } else {
        await signInWithEmailAndPassword(auth, values.email, values.password);
        toast({ title: 'Witaj z powrotem!' });
      }
      router.push('/dashboard');
    } catch (error: any) {
      console.error(error);
      let message = 'Wystąpił nieoczekiwany błąd.';
      if (error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password') {
        message = 'Nieprawidłowy email lub hasło.';
      } else if (error.code === 'auth/email-already-in-use') {
        message = 'Ten adres email jest już zajęty.';
      }
      toast({
        variant: 'destructive',
        title: 'Błąd uwierzytelniania',
        description: message,
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-headline">
          {mode === 'login' ? 'Witaj z powrotem!' : 'Utwórz konto'}
        </CardTitle>
        <CardDescription>
          {mode === 'login'
            ? 'Zaloguj się, aby uzyskać dostęp do swoich list zakupów.'
            : 'Zacznij korzystać ze wspólnych list zakupów.'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input placeholder="name@example.com" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Hasło</FormLabel>
                  <FormControl>
                    <Input type="password" placeholder="••••••••" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" className="w-full bg-accent text-accent-foreground hover:bg-accent/90" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {mode === 'login' ? 'Zaloguj się' : 'Zarejestruj się'}
            </Button>
          </form>
        </Form>
      </CardContent>
      <CardFooter className="text-sm">
        {mode === 'login' ? (
          <p>
            Nie masz konta?{' '}
            <Link href="/signup" className="underline text-primary font-medium">
              Zarejestruj się
            </Link>
          </p>
        ) : (
          <p>
            Masz już konto?{' '}
            <Link href="/login" className="underline text-primary font-medium">
              Zaloguj się
            </Link>
          </p>
        )}
      </CardFooter>
    </Card>
  );
}
