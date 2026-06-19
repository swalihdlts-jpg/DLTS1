export const isAdminUser = (user) => {
  return user?.role === 'admin' || user?._app_role === 'admin';
};