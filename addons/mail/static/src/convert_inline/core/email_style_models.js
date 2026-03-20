export class StyleInfo extends Map {
    getPropertyValue(propertyName) {
        return this.get(propertyName)?.value ?? "";
    }
    getPropertyPriority(propertyName) {
        return this.get(propertyName)?.priority ?? "";
    }
    getPropertySequence(propertyName) {
        return this.get(propertyName)?.sequence ?? 0;
    }
}
