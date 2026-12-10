// Days remaining until a guest's checkout date (negative = overdue).
export const getDaysRemaining = (checkOutDate: string): number => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const checkOut = new Date(checkOutDate);
  checkOut.setHours(0, 0, 0, 0);
  const diffMs = checkOut.getTime() - today.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
};
