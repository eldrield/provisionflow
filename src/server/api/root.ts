import { createCallerFactory, createTRPCRouter } from "~/server/api/trpc";
import { publicProcedure } from "~/lib/auth/rbac";
import { requestRouter } from "~/server/api/routers/request";
import { taskRouter } from "~/server/api/routers/task";
import { userRouter } from "~/server/api/routers/user";
import { questionnaireRouter } from "~/server/api/routers/questionnaire";
import { inventoryRouter } from "~/server/api/routers/inventory";
import { licenseRouter } from "~/server/api/routers/license";
import { dashboardRouter } from "~/server/api/routers/dashboard";
import { settingsRouter } from "~/server/api/routers/settings";
import { softwareCatalogRouter } from "~/server/api/routers/software-catalog";
import { equipmentTypeRouter } from "~/server/api/routers/equipment-type";
import { departmentRouter } from "~/server/api/routers/department";
import { taskTemplateRouter } from "~/server/api/routers/task-template";
import { complianceRouter } from "~/server/api/routers/compliance";
import { catalogItemRouter } from "~/server/api/routers/catalog-item";
import { formTemplateRouter } from "~/server/api/routers/form-template";
import { formResponseRouter } from "~/server/api/routers/form-response";
import { requestActivityRouter } from "~/server/api/routers/request-activity";
import { formRouter } from "~/server/api/routers/form";
import { employeeRouter } from "~/server/api/routers/employee";

/**
 * This is the primary router for your server.
 *
 * All routers added in /api/routers should be manually added here.
 */
export const appRouter = createTRPCRouter({
  healthz: publicProcedure.query(() => ({ status: "ok" as const })),
  request: requestRouter,
  task: taskRouter,
  user: userRouter,
  questionnaire: questionnaireRouter,
  inventory: inventoryRouter,
  license: licenseRouter,
  dashboard: dashboardRouter,
  settings: settingsRouter,
  softwareCatalog: softwareCatalogRouter,
  equipmentType: equipmentTypeRouter,
  department: departmentRouter,
  taskTemplate: taskTemplateRouter,
  compliance: complianceRouter,
  catalogItem: catalogItemRouter,
  formTemplate: formTemplateRouter,
  formResponse: formResponseRouter,
  requestActivity: requestActivityRouter,
  form: formRouter,
  employee: employeeRouter,
});

// export type definition of API
export type AppRouter = typeof appRouter;

/**
 * Create a server-side caller for the tRPC API.
 * @example
 * const trpc = createCaller(createContext);
 * const res = await trpc.post.all();
 *       ^? Post[]
 */
export const createCaller = createCallerFactory(appRouter);
