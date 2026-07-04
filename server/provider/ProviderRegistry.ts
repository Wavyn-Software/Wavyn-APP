import FollowProvider from "./FollowProvider";

class ProviderRegistry {
    private readonly providers = [new FollowProvider()];

    find(
        provider: string,

        type: string
    ) {
        return this.providers.find(p => p.provider === provider && p.type === type);
    }
}

export default new ProviderRegistry();
