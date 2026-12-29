import { useWalletContext } from "../context/Wallet";
import { getPortfolioPositionsV1, getPortfolioRowsV1, getPortfolioTotalUsdV1 } from "../helpers/portfolioV1";

export function usePortfolioV1() {
    const {
        contractProtocolStatusV1,
        displayPricesV1,
        userBalanceV1,
        userBaseCoinBalance,
        userLending,
        contractLendingStatus,
        userOmocBalance,
        userVesting,
        isVestingLoaded,
    } = useWalletContext();

    const lendingEnabled = Boolean(import.meta.env.REACT_APP_LENDING_READER);
    const positions = getPortfolioPositionsV1({
        lendingEnabled,
        lending: userLending.data,
        lendingStatus: contractLendingStatus.data,
        staking: userOmocBalance.data,
        vestingEnabled: isVestingLoaded(),
        vesting: userVesting.data,
    });
    const rows = getPortfolioRowsV1(displayPricesV1, userBalanceV1, userBaseCoinBalance, positions);

    return {
        rows,
        totalUSD: getPortfolioTotalUsdV1(rows),
        ready: contractProtocolStatusV1.data != null && userBalanceV1.data != null,
    };
}
