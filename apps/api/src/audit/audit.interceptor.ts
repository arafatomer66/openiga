import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';

/**
 * Phase 0: log-only audit interceptor. Phase 1 wires it to `core.audit_event`
 * with before/after snapshots driven by the mutating service layer.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = ctx.switchToHttp().getRequest<{ method: string; url: string }>();
    const start = Date.now();
    return next.handle().pipe(
      tap({
        next: () => {
          if (req.method !== 'GET') {
            this.logger.log(`${req.method} ${req.url} (${Date.now() - start}ms)`);
          }
        },
      }),
    );
  }
}
