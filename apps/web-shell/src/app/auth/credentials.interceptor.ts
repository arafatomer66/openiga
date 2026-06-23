import type { HttpInterceptorFn } from '@angular/common/http';

/** Send cookies with every API call so the session cookie reaches the backend. */
export const credentialsInterceptor: HttpInterceptorFn = (req, next) => {
  return next(req.clone({ withCredentials: true }));
};
