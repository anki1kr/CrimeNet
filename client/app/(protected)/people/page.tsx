'use client';

import { PeopleIndex } from '@/features/people/components/people-index';

export default function PeoplePage() {
  return (
    <div className="flex-1 overflow-hidden h-full">
      <PeopleIndex />
    </div>
  );
}
