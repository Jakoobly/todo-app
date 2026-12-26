/** On phones a sheet comes from the bottom, on larger screens it is a window. */
export const isPhone = () => matchMedia('(max-width: 767.98px)').matches;
