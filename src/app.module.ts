import { MiddlewareConsumer, Module, NestModule, RequestMethod } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';

import { CommonModule } from './common/common.module';
import { MailerModule } from './mailer/mailer.module';
import { AuthMiddleware } from './auth/auth.middleware';
import { OrganizationsModule } from './organizations/organizations.module';
import { ProductionCentersModule } from './production-centers/production-centers.module';
import { CategoriesModule } from './categories/categories.module';
import { InventoryModule } from './inventory/inventory.module';
import { LicensesModule } from './licenses/licenses.module';
import { MovementsModule } from './movements/movements.module';
import { MaintenanceModule } from './maintenance/maintenance.module';
import { ReportsModule } from './reports/reports.module';
import { RolesModule } from './roles/roles.module';
import { UsersModule } from './users/users.module';
import { UploadsModule } from './uploads/uploads.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),

    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', '..', 'uploads'),
      serveRoot: '/uploads',
    }),

    CommonModule,
    MailerModule,
    OrganizationsModule,
    ProductionCentersModule,
    CategoriesModule,
    InventoryModule,
    LicensesModule,
    MovementsModule,
    MaintenanceModule,
    ReportsModule,
    RolesModule,
    UsersModule,
    UploadsModule,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(AuthMiddleware)
      .exclude(
        { path: 'organizations', method: RequestMethod.GET },
        { path: 'organizations/:slug/by-slug', method: RequestMethod.GET },
        { path: 'uploads/(.*)', method: RequestMethod.GET },
        { path: '*', method: RequestMethod.OPTIONS },
      )
      .forRoutes('*');
  }
}
