import type { User } from '@/types/api';

// Mirrors CommunityService on the backend: authors manage their own content, ADMIN can delete anyone's
export function canDeleteCommunityItem(user: User | null | undefined, authorId: string): boolean {
  return !!user && (user.id === authorId || user.role === 'ADMIN');
}
