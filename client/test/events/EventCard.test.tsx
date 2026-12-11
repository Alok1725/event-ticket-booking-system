import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EventCard } from '../../src/events/EventCard';
import { anEvent } from '../fixtures';

describe('EventCard', () => {
  it('shows the event as an article headed by its name, with its details', () => {
    render(<EventCard event={anEvent()} />);

    const card = screen.getByRole('article', { name: 'Rock Night' });
    expect(within(card).getByRole('heading', { name: 'Rock Night' })).toBeInTheDocument();
    expect(within(card).getByText('ROCK-26')).toBeInTheDocument();
    expect(within(card).getByText(/concert/i)).toBeInTheDocument();
    expect(within(card).getByText('NSCI Dome, Mumbai')).toBeInTheDocument();
    expect(within(card).getByText('₹1,499')).toBeInTheDocument();
    expect(within(card).getByText('12 seats left')).toBeInTheDocument();
  });

  it('gives the start time in a machine-readable time element', () => {
    const { container } = render(<EventCard event={anEvent()} />);

    expect(container.querySelector('time')).toHaveAttribute('datetime', '2030-06-01T14:00:00.000Z');
  });

  it.each([
    [1, '1 seat left'],
    [0, 'Sold out'],
  ])('with %i seats says "%s"', (seatsAvailable, text) => {
    render(<EventCard event={anEvent({ seatsAvailable })} />);

    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('shows a free event as Free', () => {
    render(<EventCard event={anEvent({ pricePaise: 0 })} />);

    expect(screen.getByText('Free')).toBeInTheDocument();
  });
});
