import { Module } from '@nestjs/common';
import { ProductionCentersController } from './production-centers.controller';
import { ProductionCentersService } from './production-centers.service';
import { MailerModule } from '../mailer/mailer.module';

@Module({
  imports: [MailerModule],
  controllers: [ProductionCentersController],
  providers: [ProductionCentersService],
  exports: [ProductionCentersService],
})
export class ProductionCentersModule {}
