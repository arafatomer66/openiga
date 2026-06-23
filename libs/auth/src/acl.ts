/**
 * ACL evaluator — phase 0 stub. The query interceptor that compiles
 * row-level predicates into WHERE clauses lands in phase 1 alongside
 * the RBAC schema (app_role, program_function, etc.).
 */

export interface AclContext {
  userId: string;
  roles: readonly string[];
}

export interface AclDecision {
  allowed: boolean;
  reason: string;
}

export class AclEvaluator {
  isSuperuser(ctx: AclContext): boolean {
    return ctx.roles.includes('system.superuser');
  }

  decide(ctx: AclContext, _objectType: string, _permission: string): AclDecision {
    if (this.isSuperuser(ctx)) {
      return { allowed: true, reason: 'superuser bypass' };
    }
    // Phase 1: consult metamodel.object_acl + compiled predicates.
    return { allowed: false, reason: 'no rule matched (phase 0 default-deny)' };
  }
}
