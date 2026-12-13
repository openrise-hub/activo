import {
  mutationGeneric,
  queryGeneric,
  type DataModelFromSchemaDefinition,
  type GenericMutationCtx,
  type GenericQueryCtx,
  type MutationBuilder,
  type QueryBuilder,
} from "convex/server";
import type { GenericId } from "convex/values";
import type schema from "../schema";
import type { AuthIdentity, CompanyMemberRecord, RlsContext } from "./rls";

export type DataModel = DataModelFromSchemaDefinition<typeof schema>;
export type QueryCtx = GenericQueryCtx<DataModel>;
export type MutationCtx = GenericMutationCtx<DataModel>;
export type CompanyId = GenericId<"companies">;

export const query: QueryBuilder<DataModel, "public"> = queryGeneric;
export const mutation: MutationBuilder<DataModel, "public"> = mutationGeneric;

export function createConvexRlsContext(
  ctx: Pick<QueryCtx, "auth" | "db">
): RlsContext<CompanyId> {
  return {
    auth: {
      getUserIdentity: async (): Promise<AuthIdentity | null> => {
        const identity = await ctx.auth.getUserIdentity();
        if (identity === null) {
          return null;
        }
        return {
          subject: identity.subject,
          email: identity.email,
          name: identity.name,
        };
      },
    },
    findMembership: async (
      companyId: CompanyId,
      userId: string
    ): Promise<CompanyMemberRecord<CompanyId> | null> => {
      const record = await ctx.db
        .query("companyMembers")
        .withIndex("by_company_user", (q) =>
          q.eq("companyId", companyId).eq("userId", userId)
        )
        .unique();
      if (record === null) {
        return null;
      }
      return {
        _id: record._id,
        companyId: record.companyId,
        userId: record.userId,
        role: record.role,
      };
    },
  };
}
