// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title RewardRing — On-chain referral and loyalty reward system
contract RewardRing {
    struct Member {
        address referrer;
        uint256 joinedAt;
        uint256 referralCount;
        uint256 totalEarned;
        bool registered;
    }

    address public owner;
    uint256 public referralReward;
    uint256 public joinReward;
    uint256 public totalMembers;
    uint256 public totalPaid;

    mapping(address => Member) public members;
    address[] public memberList;

    event Registered(address indexed member, address referrer, uint256 joinedAt);
    event RewardClaimed(address indexed member, uint256 amount);
    event Deposited(address by, uint256 amount);

    constructor() {
        owner = msg.sender;
        referralReward = 0.0001 ether;
        joinReward = 0.00005 ether;
    }

    receive() external payable { emit Deposited(msg.sender, msg.value); }

    function deposit() external payable { emit Deposited(msg.sender, msg.value); }

    function register(address referrer) external {
        require(!members[msg.sender].registered, "Already registered");
        require(referrer != msg.sender, "Cannot refer self");
        members[msg.sender] = Member(referrer, block.timestamp, 0, 0, true);
        memberList.push(msg.sender);
        totalMembers++;
        emit Registered(msg.sender, referrer, block.timestamp);
        // Pay join reward if pool has funds
        if (joinReward > 0 && address(this).balance >= joinReward) {
            members[msg.sender].totalEarned += joinReward;
            totalPaid += joinReward;
            (bool ok,) = msg.sender.call{value: joinReward}("");
            if (ok) emit RewardClaimed(msg.sender, joinReward);
        }
        // Pay referrer if valid registered member
        if (referrer != address(0) && members[referrer].registered) {
            members[referrer].referralCount++;
            if (referralReward > 0 && address(this).balance >= referralReward) {
                members[referrer].totalEarned += referralReward;
                totalPaid += referralReward;
                (bool ok,) = referrer.call{value: referralReward}("");
                if (ok) emit RewardClaimed(referrer, referralReward);
            }
        }
    }

    function getMember(address who) external view returns (
        address referrer, uint256 joinedAt, uint256 referralCount, uint256 totalEarned, bool registered
    ) {
        Member storage m = members[who];
        return (m.referrer, m.joinedAt, m.referralCount, m.totalEarned, m.registered);
    }

    function setReferralReward(uint256 amount) external { require(msg.sender == owner); referralReward = amount; }
    function setJoinReward(uint256 amount) external { require(msg.sender == owner); joinReward = amount; }
    function poolBalance() external view returns (uint256) { return address(this).balance; }

    function getLeaderboard(uint256 count) external view returns (address[] memory addrs, uint256[] memory referrals) {
        uint256 len = memberList.length;
        uint256 n = count > len ? len : count;
        addrs = new address[](n);
        referrals = new uint256[](n);
        for (uint256 i = 0; i < n; i++) {
            addrs[i] = memberList[len - 1 - i];
            referrals[i] = members[memberList[len - 1 - i]].referralCount;
        }
    }
}
