import type { IProductRepository, PaginatedProductsResult } from "./product.repository.interface";
import type { SearchProductsInput } from "./product.schema";

export interface IProductSearchService {
  searchProducts(query: SearchProductsInput): Promise<PaginatedProductsResult>;
}

export class PrismaProductSearchService implements IProductSearchService {
  constructor(private readonly productRepository: IProductRepository) {}

  public async searchProducts(query: SearchProductsInput): Promise<PaginatedProductsResult> {
    return this.productRepository.searchProducts(query);
  }
}
