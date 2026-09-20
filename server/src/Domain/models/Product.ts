export class Product{
    public constructor(
        public id: number = 0,
        public name: string = "",
        public price: number = 0,
        public description: string | null = null,
        public image: string | null = null,
        public stock: number = 0,
        public category: string = "",
    ) {}
}
