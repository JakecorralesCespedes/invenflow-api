import { Module } from '@nestjs/common';
import { OrganizationsController } from './organizations.controller';
import { OrganizationsService } from './organizations.service';
import { UploadsModule } from '../uploads/uploads.module';
import { PermissionGuard } from '../common/guards/permission.guard';

@Module({
  imports: [UploadsModule],
  controllers: [OrganizationsController],
  providers: [OrganizationsService, PermissionGuard],
  exports: [OrganizationsService],
})
export class OrganizationsModule {}
