export type Role = 'user' | 'admin';
export type BookingStatus = 'confirmed' | 'cancelled';

export interface PublicUser { id: string; name: string; email: string; role: Role }

export interface EventDto {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string; // ISO-8601 UTC
  price: number;
  seatsAvailable: number;
}

export interface BookingDto {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
  cancelledAt: string | null;
  event: { name: string; venue: string; dateTime: string; code: string };
}

/** Injected so tests can control "now". */
export type Clock = () => Date;
