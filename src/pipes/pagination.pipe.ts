import { Injectable, PipeTransform, BadRequestException } from '@nestjs/common';

export interface PaginationParams {
  page: number;
  size: number;
  skip: number;
}

@Injectable()
export class PaginationPipe implements PipeTransform {
  transform(value: any): PaginationParams {
    const page = Math.max(1, parseInt(value?.page ?? '1', 10));
    const size = Math.min(100, Math.max(1, parseInt(value?.size ?? '20', 10)));

    if (isNaN(page) || isNaN(size)) {
      throw new BadRequestException('Invalid pagination params');
    }

    return { page, size, skip: (page - 1) * size };
  }
}
