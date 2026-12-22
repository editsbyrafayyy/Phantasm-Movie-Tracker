import type { Metadata } from 'next';
import { Suspense } from 'react';
import AddMovieForm from '@/components/forms/AddMovieForm';
import PageHeader from '@/components/ui/PageHeader';
import { FormFieldsSkeleton } from '@/components/forms/FormSkeleton';
import RateBacklogLink from '@/components/vault/rate/RateBacklogLink';

export const metadata: Metadata = {
  title: 'Log a Film — Phantasm',
};

export default function AddMoviePage() {
  return (
    <div className="page-container form-page is-wide">
      <PageHeader
        title="Log"
        accent="a film"
        subtitle={<>
          Only the title and subgenre are required.
          <Suspense fallback={null}><RateBacklogLink /></Suspense>
        </>}
      />

      <Suspense fallback={<FormFieldsSkeleton tape />}>
        <AddMovieForm />
      </Suspense>
    </div>
  );
}
