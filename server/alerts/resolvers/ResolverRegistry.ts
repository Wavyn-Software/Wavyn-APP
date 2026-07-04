import FollowResolver from "./FollowResolver";

class ResolverRegistry {
    private readonly resolvers = [new FollowResolver()];

    get(type: string) {
        return this.resolvers.find(r => r.type === type);
    }
}

export default new ResolverRegistry();
